// The services a dentist can pick on the Lab Link form. Same catalogue as the portal; all are
// on until the lab switches some off, so a service added later shows by itself.
import { SERVICE_CATEGORIES, type ServiceCategory } from '../pages/CreateCasePage';
import type { LinkConfig } from './store';

export { SERVICE_CATEGORIES };
export const ALL_SERVICE_IDS = SERVICE_CATEGORIES.flatMap(c => c.items.map(i => i.id));

/** What the form lists, without empty groups. */
export const servicesOnForm = (config: LinkConfig): ServiceCategory[] => {
  const off = new Set(config.hiddenServices ?? []);
  return SERVICE_CATEGORIES.map(c => ({ ...c, items: c.items.filter(i => !off.has(i.id)) })).filter(c => c.items.length);
};

/** Bridge types need their group to make sense away from the list: “Bridge · Pontic”. */
export function serviceName(id: string) {
  const cat = SERVICE_CATEGORIES.find(c => c.items.some(i => i.id === id));
  const item = cat?.items.find(i => i.id === id);
  return !item ? '' : cat!.id === 'bridge' ? `Bridge · ${item.label}` : item.label;
}
