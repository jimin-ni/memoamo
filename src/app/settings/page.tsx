import { SettingsBook } from "@/components/settings/settings-book";
import { pretendard } from "@/app/fonts/onboarding";

// 설정 화면
export default function SettingsPage() {
  return (
    <div className={`${pretendard.variable}`}>
      <SettingsBook />
    </div>
  );
}
