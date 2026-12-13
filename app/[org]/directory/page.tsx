import { Suspense } from "react";
import DirectoryView from "@/components/directory/directory-view";
import { DirectorySkeleton } from "@/components/skeleton/skeletons";

type SearchParams = Parameters<typeof DirectoryView>[0]["searchParams"];

export default function DirectoryPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<DirectorySkeleton />}>
      <DirectoryView searchParams={searchParams} />
    </Suspense>
  );
}
