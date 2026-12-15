import RoleNavigation from "../../components/RoleNavigation";
import RoleAccessGuard from "../../components/RoleAccessGuard";

export default function CoachLayout({ children }) {
  return (
    <RoleAccessGuard expectedRole="coach">
      <RoleNavigation role="coach" />
      {children}
    </RoleAccessGuard>
  );
}
