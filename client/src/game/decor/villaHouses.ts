/**
 * Underbough's houses for sale, `villa-1` on, as the city crate lays them (`explore_hub::underbough::houses`, in its
 * order, the Hall, the Bough and the Post House left out): each its width along its front and depth back from it,
 * metres, its storeys, whether its upper storey is jettied over its back as well as its front, and where its door
 * stands along its front from the middle, toward the right of one facing it. The city crate's test reads each row
 * (`explore_hub/homes_tests.rs`).
 */
export type VillaHouse = readonly [wide: number, deep: number, storeys: number, backJetty: boolean, door: number];

export const VILLA_HOUSES: readonly VillaHouse[] = [
  [10.5, 9, 2, false, -3.52], // villa-1
  [11.5, 10, 1, false, 3.49], // villa-2
  [8.2, 8, 2, false, 0.44], // villa-3
  [13, 9.5, 2, true, 1.88], // villa-4
  [9, 8.5, 2, false, 0.7], // villa-5
  [11, 9, 2, false, 0.64], // villa-6
  [9, 8.5, 2, false, -2], // villa-7
  [11, 9, 2, true, -3.54], // villa-8
  [8.5, 8.5, 2, true, -1.5], // villa-9
  [13, 9.5, 2, false, -0.04], // villa-10
  [8.5, 8, 2, true, 0.48], // villa-11
  [11, 9, 1, false, 1.68], // villa-12
  [8, 8, 2, false, 2.22], // villa-13
  [10, 9, 2, false, -0.36], // villa-14
  [11, 9, 2, false, 0.71], // villa-15
  [9, 8, 2, true, 1.26], // villa-16
  [10, 8.5, 1, false, -0.67], // villa-17
  [11, 9, 2, false, 3.86], // villa-18
  [10, 8.5, 1, true, 2.8], // villa-19
  [10, 9, 2, false, 1.26], // villa-20
  [9, 8, 2, true, 0.16], // villa-21
  [10, 9, 1, true, 0.71], // villa-22
  [10, 9, 1, false, 3.3], // villa-23
  [10, 9, 2, true, 0.42], // villa-24
  [9, 8, 2, false, -2.36], // villa-25
  [9, 8, 1, false, -1.09], // villa-26
  [8.5, 7, 1, false, 0], // villa-27
  [8, 7, 1, false, 0], // villa-28
  [9, 7, 1, true, 0], // villa-29
  [8, 7, 1, true, 0], // villa-30
  [9, 7, 1, true, 0], // villa-31
];
