// Coordinates use the existing aurora's icon row as a 100 × 100 canvas.
// Widths are relative to the row width. Tilt is in degrees.
type Slot = [x: number, y: number, width: number, tilt: number];

interface Arrangement {
  name: string;
  spotlight?: boolean;
  slots: Slot[];
}

function mirror(left: Slot[], center: Slot): Slot[] {
  return [
    ...left,
    center,
    ...left
      .toReversed()
      .map(([x, y, width, tilt]): Slot => [-x, y, width, -tilt]),
  ];
}

export const designs: Arrangement[] = [
  {
    name: "Fan",
    slots: mirror(
      [
        [-39.5, 79, 8.2, -24],
        [-27, 53, 9.2, -16],
        [-14, 37, 10, -8],
      ],
      [0, 31, 11.4, 0]
    ),
  },
  {
    name: "Dock",
    spotlight: true,
    slots: mirror(
      [
        [-33, 54, 7.8, 0],
        [-22, 54, 7.8, 0],
        [-11, 54, 7.8, 0],
      ],
      [0, 54, 7.8, 0]
    ),
  },
  {
    name: "Wings",
    spotlight: true,
    slots: mirror(
      [
        [-45, 154, 8.6, -12],
        [-37, 68, 8.7, 9],
        [-24, 21, 8.2, -10],
      ],
      [0, 46, 11.6, 0]
    ),
  },
  {
    name: "Wave",
    slots: mirror(
      [
        [-43, 35, 8.3, -6],
        [-29, 78, 9.2, 6],
        [-15, 27, 8.6, -6],
      ],
      [0, 66, 10.1, 0]
    ),
  },
  {
    name: "Orbit",
    spotlight: true,
    slots: mirror(
      [
        [-42, 52, 8, 0],
        [-23, 16, 7, -5],
        [-19, 84, 8.7, 6],
      ],
      [0, 48, 12, 0]
    ),
  },
  {
    name: "Cover flow",
    slots: mirror(
      [
        [-36, 45, 9, 0],
        [-27, 45, 10.2, 0],
        [-16, 45, 11.2, 0],
      ],
      [0, 45, 13, 0]
    ),
  },
  {
    name: "Constellation",
    spotlight: true,
    slots: [
      [-44, 79, 7, -13],
      [-31, 19, 7.7, -6],
      [-17.5, 68, 8.8, 7],
      [0, 33, 10.8, 0],
      [17, 76, 8.8, -9],
      [29, 24, 6.7, 9],
      [44, 50, 7.6, 12],
    ],
  },
  {
    name: "Bookends",
    spotlight: true,
    slots: mirror(
      [
        [-43, 214, 7.9, -10],
        [-45, 145, 8.5, 6],
        [-40, 76, 8.8, -8],
      ],
      [0, 45, 13, 0]
    ),
  },
  {
    name: "Clusters",
    spotlight: true,
    slots: [
      [-39, 68, 8.2, -15],
      [-30, 11, 6.7, 6],
      [-23, 73, 10.6, -7],
      [0, 45, 13, 0],
      [22, 38, 10.4, 9],
      [35, 83, 8.6, -8],
      [40, 14, 6.5, 12],
    ],
  },
  {
    name: "Horizon",
    slots: mirror(
      [
        [-43, 85, 7.2, -16],
        [-29, 66, 7.8, -11],
        [-15, 51, 8.4, -6],
      ],
      [0, 42, 10.3, 0]
    ),
  },
];

export const previewPath = (index: number) =>
  index === 0 ? "/heroes" : `/heroes/${index + 1}`;
