// Small synthetic world used by the tests and the local preview. No account data.
export const metadata = (locale: string) => ({
  locale, player: { id: 1, sitter: 0 },
  village: { id: 1, buildings: {
    main: 20, barracks: 15, stable: 10, garage: 5, smith: 12, market: 10,
    wood: 24, stone: 23, iron: 22, farm: 20, storage: 21, wall: 15, hide: 4, place: 1,
  } },
});

export const prices = {
  spear: { wood: 50, stone: 30, iron: 10 },
  sword: { wood: 30, stone: 30, iron: 70 },
  axe: { wood: 60, stone: 30, iron: 40 },
  spy: { wood: 50, stone: 50, iron: 20 },
  light: { wood: 125, stone: 100, iron: 250 },
  ram: { wood: 300, stone: 200, iron: 200 },
};

const buildings = Object.keys(metadata("en").village.buildings).map(id => {
  const max = id === "place" ? 1 : 30;
  return `<${id}><min_level>0</min_level><max_level>${max}</max_level>
    <wood>90</wood><stone>80</stone><iron>70</iron><pop>5</pop>
    <wood_factor>1.2</wood_factor><stone_factor>1.2</stone_factor><iron_factor>1.2</iron_factor>
    <pop_factor>1.1</pop_factor></${id}>`;
});
const units = Object.keys(prices).map(id => `<${id}><pop>1</pop><carry>25</carry><build_time>300</build_time></${id}>`);

export const responses: Record<string, string> = {
  get_config: "<config><speed>1</speed></config>",
  get_building_info: "<config>" + buildings.join("") + "</config>",
  get_unit_info: "<config>" + units.join("") + "</config>",
};
