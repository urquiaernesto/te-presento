import type { Metadata } from "next";
import { PantallaSala } from "@/components/sala/PantallaSala";

export const metadata: Metadata = { title: "Te Presento · Pantalla de la sala" };

export default function Sala() {
  return <PantallaSala />;
}
