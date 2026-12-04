import Admonition from '@theme/Admonition';
import type { JSX, ReactNode } from 'react';

/**
 * The standard "now try it on the real robot" steps. The browser IDE simulates the robot; to drive
 * a real XRP, students pull the same repo into their local WPILib VS Code.
 */
export default function RunOnXRP({ children }: { children?: ReactNode }): JSX.Element {
  return (
    <Admonition type="info" title="Run it on your XRP">
      <ol>
        <li>
          In the IDE, check the status bar says <strong>Saved · committed</strong>.
        </li>
        <li>
          In WPILib VS Code, open your <code>xrp-&lt;your-username&gt;</code> folder and run{' '}
          <code>git pull</code> in the terminal.
        </li>
        <li>Power on the XRP and join its Wi-Fi network (password <code>xrp-wpilib</code>).</li>
        <li>
          Click the <strong>…</strong> menu (top right) → <strong>Simulate Robot Code</strong>, then
          pick a mode in the Sim GUI.
        </li>
        <li>
          Changed something while testing? <code>git commit -am "what I changed"</code> then{' '}
          <code>git push</code>, and the IDE picks it up.
        </li>
      </ol>
      {children}
    </Admonition>
  );
}
