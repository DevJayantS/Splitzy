import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LayoutDashboard, LogOut } from "lucide-react";
import { BarLoader } from "react-spinners";
import { Button } from "./ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { useAuth } from "@/context/AuthContext";

export default function Header() {
  const { user, isLoading, isAuthenticated, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate("/");
  };

  return (
    <header className="fixed top-0 w-full border-b bg-white/95 backdrop-blur z-50 supports-[backdrop-filter]:bg-white/60">
      <nav className="container mx-auto px-4 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <img
            src="/logos/logo.png"
            alt="Splitzy Logo"
            className="h-16 w-auto object-contain"
          />
        </Link>

        {pathname === "/" && (
          <div className="hidden md:flex items-center gap-6">
            <a
              href="#features"
              className="text-sm font-medium hover:text-violet-600 transition"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="text-sm font-medium hover:text-violet-600 transition"
            >
              How It Works
            </a>
          </div>
        )}

        <div className="flex items-center gap-4">
          {isAuthenticated ? (
            <>
              <Link to="/dashboard">
                <Button
                  variant="outline"
                  className="hidden md:inline-flex items-center gap-2 hover:text-violet-600 hover:border-violet-600 transition"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  Dashboard
                </Button>
                <Button
                  variant="ghost"
                  className="md:hidden w-10 h-10 p-0"
                  aria-label="Dashboard"
                >
                  <LayoutDashboard className="h-4 w-4" />
                </Button>
              </Link>

              <Popover open={menuOpen} onOpenChange={setMenuOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    aria-label="Account menu"
                    className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
                  >
                    <Avatar className="w-10 h-10 cursor-pointer border">
                      <AvatarImage src={user?.imageUrl} alt={user?.name} />
                      <AvatarFallback className="bg-violet-100 text-violet-700 font-semibold">
                        {user?.name?.charAt(0)?.toUpperCase() || "?"}
                      </AvatarFallback>
                    </Avatar>
                  </button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-64 p-3 shadow-xl">
                  <div className="flex items-center gap-3 pb-3 border-b">
                    <Avatar className="w-10 h-10">
                      <AvatarImage src={user?.imageUrl} alt={user?.name} />
                      <AvatarFallback className="bg-violet-100 text-violet-700 font-semibold">
                        {user?.name?.charAt(0)?.toUpperCase() || "?"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">
                        {user?.name}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {user?.email}
                      </p>
                    </div>
                  </div>
                  <div className="pt-2">
                    <Button
                      type="button"
                      variant="ghost"
                      className="w-full justify-start text-red-600 hover:text-red-700 hover:bg-red-50"
                      onClick={handleLogout}
                    >
                      <LogOut className="h-4 w-4 mr-2" />
                      Sign Out
                    </Button>
                  </div>
                </PopoverContent>
              </Popover>
            </>
          ) : (
            <>
              <Button variant="ghost" asChild>
                <Link to="/sign-in">Sign In</Link>
              </Button>

              <Button
                className="bg-violet-600 hover:bg-violet-700 border-none"
                asChild
              >
                <Link to="/sign-up">Get Started</Link>
              </Button>
            </>
          )}
        </div>
      </nav>
      {isLoading && <BarLoader width="100%" color="#8b5cf6" />}
    </header>
  );
}
