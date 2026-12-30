"use client";

import { useParams } from "next/navigation";
import { AdvertisementForm } from "../../../../components/admin/AdvertisementForm";

export default function EditAdvertisementPage() {
  const params = useParams<{ id: string }>();
  return <AdvertisementForm advertisementId={params.id} />;
}
