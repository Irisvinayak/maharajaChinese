import BillView from "@/components/bill/BillView";

export default function CustomerBillPage({ params }) {
  return <BillView params={params} backHref="/orders" />;
}
