import RoleNavigation from "../../components/RoleNavigation";
import RoleAccessGuard from "../../components/RoleAccessGuard";
import ChristmasDecor from "../../components/ChristmasDecor";

export default function CoachLayout({ children }) {
  return (
    <RoleAccessGuard expectedRole="coach">
      <RoleNavigation role="coach" />
      <ChristmasDecor />
      {children}
    </RoleAccessGuard>
  );
}
