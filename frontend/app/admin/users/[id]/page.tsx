"use client";

import { useParams } from "next/navigation";
import { UserForm } from "../../../../components/admin/UserForm";

export default function EditUserPage() {
  const params = useParams<{ id: string }>();
  return <UserForm userId={params.id} />;
}
