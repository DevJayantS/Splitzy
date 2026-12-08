import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "@/context/AuthContext";
import Header from "@/components/header";
import ProtectedLayout from "@/components/protected-route";
import { Toaster } from "@/components/ui/sonner";
import LandingPage from "@/pages/LandingPage";
import SignInPage from "@/pages/SignInPage";
import SignUpPage from "@/pages/SignUpPage";
import DashboardPage from "@/pages/dashboard/DashboardPage";
import ContactsPage from "@/pages/contacts/ContactsPage";
import NewExpensePage from "@/pages/expenses/NewExpensePage";
import GroupExpensesPage from "@/pages/groups/GroupExpensesPage";
import PersonExpensesPage from "@/pages/person/PersonExpensesPage";
import SettlementPage from "@/pages/settlements/SettlementPage";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Header />
        <main className="min-h-screen">
          <Toaster richColors />
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/sign-in" element={<SignInPage />} />
            <Route path="/sign-up" element={<SignUpPage />} />

            <Route element={<ProtectedLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/contacts" element={<ContactsPage />} />
              <Route path="/expenses/new" element={<NewExpensePage />} />
              <Route path="/groups/:id" element={<GroupExpensesPage />} />
              <Route path="/person/:id" element={<PersonExpensesPage />} />
              <Route
                path="/settlements/:type/:id"
                element={<SettlementPage />}
              />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </AuthProvider>
    </BrowserRouter>
  );
}
