import { useQuery } from "@tanstack/react-query";
import { getHealth } from "./services/health";

export default function App() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["health"],
    queryFn: getHealth,
  });

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-900 text-white">
      <div className="text-center">
        <h1 className="text-3xl font-bold">Budgy</h1>
        <p className="mt-2 text-slate-300">
          {isLoading && "Checking backend..."}
          {error && "Backend unreachable"}
          {data && `Backend status: ${data.status}`}
        </p>
      </div>
    </div>
  );
}