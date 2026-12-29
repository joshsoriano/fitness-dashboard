import { defaultLayout } from '@/config/layout';
import { layoutSchema, resetLayout, saveLayout } from '@/server/layout';

export async function PUT(request: Request) {
  const layout = layoutSchema.safeParse(await request.json().catch(() => null));
  if (!layout.success) return Response.json({ error: 'That layout is not valid.' }, { status: 400 });
  saveLayout(layout.data);
  return Response.json(layout.data);
}

export async function DELETE() {
  resetLayout();
  return Response.json(defaultLayout);
}
