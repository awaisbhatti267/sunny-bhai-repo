import NewTravelDetailPage from "@/new-ui/travel/[id]/page";

export default function TravelDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <NewTravelDetailPage params={params} />;
}
