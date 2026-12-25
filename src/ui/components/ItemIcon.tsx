import { resolveAssetUrl } from '../../game/assetUrl';
import type { ItemIconId } from '../itemInfo';

/** Picture of an item. The button or text around it carries the name. */
export function ItemIcon({ icon }: { icon: ItemIconId }) {
  return (
    <img
      class="item-icon"
      src={resolveAssetUrl(`assets/ui/icon_${icon}.png`)}
      alt=""
      draggable={false}
    />
  );
}
