from datetime import date, timedelta
from sqlalchemy.orm import Session
from ortools.sat.python import cp_model  # type: ignore
from fastapi import HTTPException
from models import Role, User, Availability, Schedule

def generate_weekly_schedule(db: Session, start_date: date):
    # getting all roles to know which roles we need to schedule for
    db_roles = db.query(Role).all()
    if not db_roles:
        raise HTTPException(status_code=400, detail="No roles defined in the system. Please add roles first.")
    roles_list = [r.name for r in db_roles]

    #clearing existing schedule for the week
    db.query(Schedule).delete()
    db.commit()

    all_users = db.query(User).all()
    
    #getting all availability
    constraints = db.query(Availability).filter(
        Availability.date >= start_date,
        Availability.date < start_date + timedelta(days=7),
        Availability.is_available == False
    ).all()
    blocked_set = {f"{c.user_id}|{c.date}|{c.shift_type}" for c in constraints}

    shifts_list = ["morning", "evening", "night"]
    num_days = 7
    
    model = cp_model.CpModel()
    shifts = {}
    slots_filled = []

    user_ids = [u.id for u in all_users]
    
    #building the decision variables for each user, day, shift and role combination.
    #If the user doesn't have the role or is blocked for that slot.
    for u in all_users:
        u_roles = [r.strip() for r in (u.role or "").split(',')]
        
        for d in range(num_days):
            current_date = start_date + timedelta(days=d)
            for s_idx, s_name in enumerate(shifts_list):
                
                is_blocked = f"{u.id}|{current_date}|{s_name}" in blocked_set
                
                for r_idx, role_name in enumerate(roles_list):
                    if role_name in u_roles and not is_blocked:
                        shifts[(u.id, d, s_idx, r_idx)] = model.NewBoolVar(f'u{u.id}_d{d}_s{s_idx}_r{r_idx}')
                    else:
                        shifts[(u.id, d, s_idx, r_idx)] = model.NewConstant(0)

    # =============== Decision Constraints ===============
    
    # max 1 user per shift-role slot
    for d in range(num_days):
        for s_idx in range(len(shifts_list)):
            for r_idx in range(len(roles_list)):
                slot_sum = sum(shifts[(uid, d, s_idx, r_idx)] for uid in user_ids)
                model.Add(slot_sum <= 1)
                slots_filled.append(slot_sum)

    # one role per user
    for uid in user_ids:
        for d in range(num_days):
            for s_idx in range(len(shifts_list)):
                model.Add(sum(shifts[(uid, d, s_idx, r_idx)] for r_idx in range(len(roles_list))) <= 1)

    #user can't work two shifts in a row (e.g. morning and evening on the same day)
    for uid in user_ids:
        for d in range(num_days):
            is_morning = sum(shifts[(uid, d, 0, r)] for r in range(len(roles_list)))
            is_evening = sum(shifts[(uid, d, 1, r)] for r in range(len(roles_list)))
            is_night   = sum(shifts[(uid, d, 2, r)] for r in range(len(roles_list)))

            model.Add(is_morning + is_evening <= 1)
            model.Add(is_evening + is_night <= 1)
            
    #user can't work night shift followed by morning shift the next day (without a split)
    for uid in user_ids:
        for d in range(num_days - 1):
            is_night_d = sum(shifts[(uid, d, 2, r)] for r in range(len(roles_list)))
            is_morning_d_plus_1 = sum(shifts[(uid, d+1, 0, r)] for r in range(len(roles_list)))
            model.Add(is_night_d + is_morning_d_plus_1 <= 1)

    # maximize total filled slots
    model.Maximize(sum(slots_filled))

    solver = cp_model.CpSolver()
    status = solver.Solve(model)

    generated_slots = []
    
    if status == cp_model.OPTIMAL or status == cp_model.FEASIBLE:
        for d in range(num_days):
            current_date = start_date + timedelta(days=d)
            for s_idx, s_name in enumerate(shifts_list):
                for r_idx, role_name in enumerate(roles_list):
                    assigned_uid = None
                    for uid in user_ids:
                        if solver.Value(shifts[(uid, d, s_idx, r_idx)]) == 1:
                            assigned_uid = uid
                            break
                    
                    new_slot = Schedule(
                        date=current_date, 
                        shift_type=s_name, 
                        role_required=role_name, 
                        assigned_user_id=assigned_uid
                    )
                    generated_slots.append(new_slot)
    
    # save generated schedule to DB
    for item in generated_slots: 
        db.add(item)
    db.commit()
    
    return len(generated_slots)