import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

export default function DashboardPage() {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-background p-6 text-foreground">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Welcome, {user?.name}</h1>
        <button
          onClick={logout}
          className="rounded-lg bg-surface-raised px-4 py-2 hover:brightness-125"
        >
          Log out
        </button>
      </div>
      <Link to="/accounts" className="mt-6 inline-block text-accent hover:underline">
        Accounts →
      </Link>
    </div>
  );
}