/** SQLite row shapes and their mapping to domain models. */
import type { Category } from '../domain/models';

export type CategoryRow = {
  id: number;
  key: string | null;
  name: string | null;
  icon_code: number;
  is_essential: number;
  archived: number;
};

export const toCategory = (r: CategoryRow): Category => ({
  id: r.id,
  key: r.key,
  name: r.name,
  iconCode: r.icon_code,
  isEssential: r.is_essential === 1,
  archived: r.archived === 1,
});
