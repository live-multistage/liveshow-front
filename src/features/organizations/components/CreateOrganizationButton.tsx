'use client';

import { Plus } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@live-show/design-system';

export function CreateOrganizationButton() {
  return (
    <Button asChild>
      <Link href="/dashboard/organizations/new">
        <Plus size={16} />
        Nova Organização
      </Link>
    </Button>
  );
}
