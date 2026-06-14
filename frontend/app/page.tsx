import Link from "next/link";
import type { ReactNode } from "react";
import { Calendar, Users, ShieldCheck, ArrowRight } from 'lucide-react';

export default function Home() {
  return (
    <div dir="ltr" className="min-h-screen flex items-center justify-center bg-gray-50 text-gray-900 px-4 font-sans">
      <div className="w-full max-w-2xl bg-white rounded-3xl shadow-xl border border-gray-100 p-8 md:p-12 text-center">
        
        {/* Title */}
        <div className="mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-blue-50 text-blue-600 mb-6 shadow-sm">
                <ShieldCheck size={32} />
            </div>
            <h1 className="text-4xl md:text-5xl font-black tracking-tight text-gray-800 mb-3">
            Shift{" "}
            <span className="text-blue-600">System</span>
            </h1>
            <p className="text-lg text-gray-500 font-medium">
            Smart shift management – simple, clear, and automated
            </p>
        </div>

        {/* Actions */}
        <div className="space-y-4">
          <MainLink
            href="/schedule"
            title="Schedule Board"
            subtitle="View the updated schedule"
            color="bg-white border-gray-200 text-gray-800 hover:border-blue-300 hover:bg-blue-50"
            icon={<Calendar size={24} className="text-blue-600"/>}
          />

          <MainLink
            href="/employee"
            title="Employee Panel"
            subtitle="Submit availability and shifts"
            color="bg-white border-gray-200 text-gray-800 hover:border-emerald-300 hover:bg-emerald-50"
            icon={<Users size={24} className="text-emerald-600"/>}
          />

          <MainLink
            href="/manager"
            title="Manager Panel"
            subtitle="Manage and approve shifts"
            color="bg-white border-gray-200 text-gray-800 hover:border-purple-300 hover:bg-purple-50"
            icon={<ShieldCheck size={24} className="text-purple-600"/>}
          />
        </div>

        {/* Footer */}
        <div className="mt-12 text-sm text-gray-400 font-medium">
          © {new Date().getFullYear()} Shift System | Shift Management
        </div>
      </div>
    </div>
  );
}

type MainLinkProps = {
  href: string;
  title: string;
  subtitle: string;
  icon: ReactNode;
  color: string;
};

function MainLink({ href, title, subtitle, icon, color }: MainLinkProps) {
  return (
    <Link
      href={href}
      className={`group flex items-center justify-between rounded-xl px-6 py-4 border-2 transition-all duration-200 shadow-sm hover:shadow-md ${color}`}
    >
      <div className="flex items-center gap-5">
        <div className="p-2 bg-white rounded-lg shadow-sm border border-gray-100 group-hover:scale-110 transition-transform">
            {icon}
        </div>
        <div className="text-left">
          <div className="text-lg font-bold text-gray-800">{title}</div>
          <div className="text-sm text-gray-500 group-hover:text-gray-600">{subtitle}</div>
        </div>
      </div>

      <ArrowRight size={20} className="text-gray-300 group-hover:text-gray-600 group-hover:translate-x-1 transition-all" />
    </Link>
  );
}
