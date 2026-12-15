import RoleNavigation from "../../components/RoleNavigation";
import RoleAccessGuard from "../../components/RoleAccessGuard";
import ChristmasDecor from "../../components/ChristmasDecor";

export default function ClientLayout({ children }) {
  return (
    <RoleAccessGuard expectedRole="client">
      <RoleNavigation role="student" />
      <ChristmasDecor />
      {children}
    </RoleAccessGuard>
  );
}
