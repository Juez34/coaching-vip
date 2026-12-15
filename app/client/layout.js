import RoleNavigation from "../../components/RoleNavigation";
import RoleAccessGuard from "../../components/RoleAccessGuard";

export default function ClientLayout({ children }) {
  return (
    <RoleAccessGuard expectedRole="client">
      <RoleNavigation role="student" />
      {children}
    </RoleAccessGuard>
  );
}
