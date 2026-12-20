import { NextResponse } from 'next/server';
import {
  getAllImmortals,
  getDragonsKB,
  getEventsCatalog,
  getTokSkills,
  listChroniclesKB,
  listCosmeticsKB,
  listItemsKB,
  listShopsKB,
  listSystemsKB,
  searchArtifacts,
} from '@/lib/db';
import { ensureSeeded } from '@/lib/seed';

export const dynamic = 'force-dynamic';

export async function GET() {
  ensureSeeded();
  const immortals = getAllImmortals();
  const tokSkills = getTokSkills();
  const artifacts = searchArtifacts('');
  const dragons = getDragonsKB();
  const eventsCatalog = getEventsCatalog();
  const items = listItemsKB();
  const chronicles = listChroniclesKB();
  const cosmetics = listCosmeticsKB();
  const systems = listSystemsKB();
  const shops = listShopsKB();
  return NextResponse.json({
    immortals,
    tokSkills,
    artifacts,
    dragons,
    eventsCatalog,
    items,
    chronicles,
    cosmetics,
    systems,
    shops,
  });
}
