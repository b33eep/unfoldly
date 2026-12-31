const TRINITY = "Trinity House · Why are lighthouses different colours and heights?";
const LIGHT_LIST = "US Coast Guard · Light List, Volume I";

export default {
  scenes: [
    {
      id: "rhythms",
      title: "A rhythm for each tower",
      scene: "./scenes.mjs#rhythms",
      start: { view: 0 },
      words: { north: "north", south: "south", time: "time →", list: "lights" },
      parts: { north: "The northern tower and its line of time", south: "The southern tower and its line of time", list: "The list of lights on board, with the northern tower marked" },
      controls: { view: "0 two towers, 1 a line of time beside each, 2 the flashes of the northern one, 3 those of the southern one as well, 4 the list in which the crew finds them" },
      sentences: [
        { text: "So the ship sees a light. But a coast has many towers, and from far away one lamp looks like the other.", focus: ["north", "south"] },
        { text: "That is why towers near each other flash differently, and a line of time beside each one shows how.", show: { view: 1 }, focus: ["north", "south"], source: TRINITY },
        { text: "This one flashes twice, and then it stays dark for a while.", show: { view: 2 }, focus: ["north"] },
        { text: "The next one along the coast flashes only once.", show: { view: 3 }, focus: ["south"] },
        { text: "On board there is a list with the rhythm of each light on this coast.", show: { view: 4 }, focus: ["list"], source: LIGHT_LIST },
        { text: "The crew counts the flashes and finds the tower in the list. That is how one light says where you are.", focus: ["list", "north"] },
      ],
    },
  ],
  sources: [
    { title: TRINITY, url: "https://www.trinityhouse.co.uk/about-us/trinity-house-faq/why-are-lighthouses-different-colours-and-heights", note: "Lighthouses near each other have different flash patterns, so that a sailor can tell them apart" },
    { title: LIGHT_LIST, url: "https://navcen.uscg.gov/sites/default/files/pdf/msi/LightList_V1_2024.pdf", note: "Such a list, for a part of the Atlantic coast. It gives the light characteristic, which is the rhythm and the colour, for each light" },
  ],
  note: "The two towers and their rhythms are invented. Real lights also differ in colour.",
};
