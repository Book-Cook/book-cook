import { Segmented } from "../Segmented/Segmented";

/** The sizes a recipe can be made at. */
export const SCALES = [0.5, 1, 2, 3];

export const formatScale = (scale: number): string =>
  `${scale === 0.5 ? "½" : scale}×`;

const OPTIONS = SCALES.map((value) => ({ value, label: formatScale(value) }));

export const ScaleControl = ({
  scale,
  onChange,
}: {
  scale: number;
  onChange: (scale: number) => void;
}) => (
  <Segmented
    label="Recipe size"
    options={OPTIONS}
    value={scale}
    onChange={onChange}
  />
);
