// Layout supplies these symbols once, outside hydrated islands.
interface Props {
  name: "chevron" | "external" | "copy" | "check" | "bookmark";
  size?: number;
  className?: string;
  fill?: string;
}

export function IconRef({ name, size = 14, className, fill }: Props) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      width={size}
      height={size}
      fill={fill}
    >
      <use href={`#${name}-symbol`} />
    </svg>
  );
}
