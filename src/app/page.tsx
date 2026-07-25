/**
 * 기능 지도 (F1) — 진입점.
 *
 * 서버에서 JSON을 읽어 필요한 만큼만 클라이언트로 넘긴다. 원본 데이터는
 * 브라우저로 보내지 않는다 (PLAN §1.1).
 */
import AppFooter from "@/components/AppFooter";
import MapExplorer from "@/components/MapExplorer";
import { loadLatestDowProfiles, loadMeta, loadStations } from "@/lib/data";

export default function Home() {
  const stations = loadStations();
  const profiles = loadLatestDowProfiles();
  const meta = loadMeta();

  return (
    <>
      <MapExplorer stations={stations} profiles={profiles} />
      <AppFooter meta={meta} />
    </>
  );
}
