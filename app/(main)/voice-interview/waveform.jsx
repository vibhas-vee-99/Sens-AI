import styles from "./waveform.module.css";

export default function Waveform({ active = false }) {
  return (
    <div aria-hidden="true" className={styles.wave} data-active={active}>
      {Array.from({ length: 71 }, (_, index) => {
        const x = index / 70;
        const envelope = Math.sin(Math.PI * x) ** 1.3;
        const height = 4 + envelope * (16 + 76 * Math.cos(index * 0.22) ** 2) * (0.65 + 0.35 * Math.sin(index * 1.8));
        return <span key={index} style={{
          height: height + "%",
          background: "hsl(" + (180 + 100 * x) + " 92% 73%)",
          animationDelay: -index * 0.13 + "s",
        }} />;
      })}
    </div>
  );
}
