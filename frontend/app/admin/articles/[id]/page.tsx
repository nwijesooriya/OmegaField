"use client";

import { useParams } from "next/navigation";
import { ArticleEditorForm } from "../../../../components/admin/ArticleEditorForm";

export default function EditArticlePage() {
  const params = useParams<{ id: string }>();
  return <ArticleEditorForm articleId={params.id} />;
}
