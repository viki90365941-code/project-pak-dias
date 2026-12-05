import { ABOUT } from '../content';
import { TentArt } from '../ui';

export default function About() {
  const Block = ({ t, children }: { t: string; children: any }) => <div className="card p-6"><h2 className="mb-3 text-xl font-bold">{t}</h2>{children}</div>;
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <div className="grid items-center gap-6 md:grid-cols-2">
        <div><h1 className="text-3xl font-bold md:text-4xl">Tentang Kami</h1><p className="mt-3 text-ivory-soft">{ABOUT.story}</p></div>
        <TentArt className="mx-auto w-full max-w-xs" />
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <Block t="Visi"><p className="text-ivory-soft">{ABOUT.vision}</p></Block>
        <Block t="Misi"><ul className="list-inside list-disc space-y-1 text-ivory-soft">{ABOUT.missions.map((m) => <li key={m}>{m}</li>)}</ul></Block>
      </div>
      <Block t="Komitmen kepada Pelanggan">
        <div className="grid gap-3 sm:grid-cols-2">{ABOUT.commitments.map((c) => <div key={c} className="rounded-2xl bg-gold-soft p-4 text-sm font-medium">✔ {c}</div>)}</div>
      </Block>
    </div>
  );
}