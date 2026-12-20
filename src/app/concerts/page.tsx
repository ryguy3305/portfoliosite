import { redirect } from "next/navigation";

// The photos are part of the interests scene now; this keeps old links working.
export default function Concerts() {
  redirect("/#interests/concerts");
}
