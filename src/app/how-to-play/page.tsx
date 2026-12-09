import type { Metadata } from "next";
import Link from "next/link";
import { Prose } from "@/components/Prose";

export const metadata: Metadata = { title: "How to play" };

export default function Page() {
  return (
    <Prose title="How to play">
      <p>Everyone gets the same map each day. You start at your headquarters in the centre with <strong>90 seconds</strong> to conquer as much land as you can.</p>
      <h2>Conquering</h2>
      <ul>
        <li>You can attack any territory that borders land you already own.</li>
        <li>Each territory has a category and a prompt with many valid answers, like <em>Name a country that borders Russia.</em> One valid answer takes it.</li>
        <li>A wrong answer costs <strong>3 seconds</strong>. Repeating the same wrong answer is free. Switching territories is always free.</li>
        <li>Spelling is forgiving: capitals, accents, punctuation, plurals and small typos in longer answers are fine.</li>
      </ul>
      <h2>Encirclement</h2>
      <p>Completely surround unclaimed land and it surrenders without a fight: <strong>+150 per territory</strong>, no answer needed. A whole pocket of territories can fall at once. Territories on the outer edge of the map can never be surrounded.</p>
      <h2>Special territories</h2>
      <ul>
        <li><strong>Landmark (★):</strong> a harder prompt worth 250. Most sit on the outer edge.</li>
        <li><strong>Fortress (castle):</strong> needs three different valid answers to the same prompt. Worth 400.</li>
        <li><strong>Supply depot (hourglass):</strong> 100 points plus 5 extra seconds on the clock.</li>
        <li><strong>Supply caravan (hourglass, two dots):</strong> needs two different valid answers. Worth 150 and 10 extra seconds, paid when the second answer lands. A gamble: fast players gain time, slow ones lose it.</li>
      </ul>
      <p>Special territories taken by encirclement count as a normal encirclement (150), not their special reward.</p>
      <h2>Scoring</h2>
      <ul>
        <li>Territory 100 · Landmark 250 · Fortress 400 · Supply 100 + 5s · Caravan 150 + 10s · Encircled 150</li>
        <li>Total conquest (all 36 territories): +500, plus 10 per second left on the clock.</li>
      </ul>
      <p>Total conquest is meant to be rare. The outer ring can&apos;t be encircled and holds most of the landmarks and fortresses, so sweeping the board takes around 26 correct answers. The two supply caravans can stretch the clock to about two minutes, if you can afford the detour. Choose where to fight.</p>
      <h2>The rules of the day</h2>
      <ul>
        <li>The map changes at midnight US Eastern time.</li>
        <li>The clock starts when you press start and keeps running if you leave, so you get one official attempt per day. You can practise the same map afterwards, unranked.</li>
        <li>Results are checked on the server by replaying every answer you gave.</li>
      </ul>
      <p>
        <Link href="/" className="font-semibold underline">Play today&apos;s map →</Link>
      </p>
    </Prose>
  );
}
