import { Navigate, Outlet, useLocation } from "react-router-dom";
import { BarLoader } from "react-spinners";
import { useAuth } from "@/context/AuthContext";

export default function ProtectedLayout() {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="container mx-auto mt-24 px-4">
        <BarLoader width="100%" color="#8b5cf6" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/sign-in" state={{ from: location }} replace />;
  }

  return (
    <div className="container mx-auto mt-24 mb-20 px-4">
      <Outlet />
    </div>
  );
}
