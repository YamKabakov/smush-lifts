import { EmptyState, PageTitle } from "@/components/ui";

export default function History() {
  return (
    <>
      <PageTitle>History</PageTitle>
      <EmptyState title="No workouts yet">Every workout you finish shows up here, on a calendar and in a list.</EmptyState>
    </>
  );
}
