from collections import Counter
from datetime import date

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from database import Base
from models import Role, Schedule, User
from services.scheduler import generate_weekly_schedule, get_max_weekly_shifts


def main():
    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    db = TestingSessionLocal()
    try:
        db.add(Role(name="staff"))
        for index in range(1, 6):
            db.add(User(name=f"Employee {index}", tz=f"demo-{index}", role="staff"))
        db.commit()

        generated_slots = generate_weekly_schedule(db, date(2026, 1, 4))
        assigned_user_ids = [
            row.assigned_user_id
            for row in db.query(Schedule).all()
            if row.assigned_user_id is not None
        ]
        counts = Counter(assigned_user_ids)
        users = db.query(User).order_by(User.id).all()

        print(f"Generated schedule slots: {generated_slots}")
        print(f"Filled assignments: {len(assigned_user_ids)}")
        print(f"Configured soft max weekly shifts: {get_max_weekly_shifts()}")
        print("Weekly assignment count per employee:")
        for user in users:
            print(f"- {user.name}: {counts[user.id]}")

        values = [counts[user.id] for user in users]
        assert len(assigned_user_ids) == generated_slots
        assert max(values) - min(values) <= 1
    finally:
        db.close()


if __name__ == "__main__":
    main()
