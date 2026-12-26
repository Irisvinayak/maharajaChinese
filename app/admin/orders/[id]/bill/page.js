import BillView from "@/components/bill/BillView";

export default function AdminBillPage({ params }) {
  return <BillView params={params} backHref="/admin/orders" />;
}
