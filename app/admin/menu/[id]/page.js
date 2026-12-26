"use client";
import { use, useEffect, useState } from "react";
import DishForm from "@/components/admin/DishForm";
import { api } from "@/lib/fetcher";

export default function EditDishPage({ params }) {
  const { id } = use(params);
  const [item, setItem] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    api(`/api/menu/${id}`).then((r) => (r.success ? setItem(r.data) : setErr(r.error)));
  }, [id]);

  if (err) return <p className="text-red-500">{err}</p>;
  if (!item) return <p className="text-gray-400">Loading...</p>;
  return <DishForm initial={item} />;
}
