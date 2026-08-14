import figlet from 'figlet';
import gradient from 'gradient-string';
import chalk from 'chalk';
import boxen from 'boxen';

const paybox = gradient(['#8B5CF6', '#6366F1', '#22D3EE']);

export function showBanner() {
  const ascii = figlet.textSync('PayBox', { font: 'ANSI Shadow' });
  console.log(paybox.multiline(ascii));
  console.log(
    boxen(
      chalk.white('Terminal dashboard for wallets, portfolios & payments\n') +
        chalk.dim('Powered by the PayBox SDK'),
      { padding: 1, margin: { top: 0, bottom: 1 }, borderStyle: 'round', borderColor: 'magenta' }
    )
  );
}

export function showGoodbye() {
  console.log('\n' + gradient(['#22D3EE', '#8B5CF6']).multiline(figlet.textSync('gg!', { font: 'Small' })));
  console.log(chalk.dim('  Thanks for using PayBox CLI ✨\n'));
}

export function successBox(message) {
  console.log(
    boxen(chalk.green.bold('✔ ') + chalk.white(message), {
      padding: 1,
      borderStyle: 'round',
      borderColor: 'green',
    })
  );
}

export function errorBox(message) {
  console.log(
    boxen(chalk.red.bold('✖ ') + chalk.white(message), {
      padding: 1,
      borderStyle: 'round',
      borderColor: 'red',
    })
  );
}

export function warnBox(message) {
  console.log(
    boxen(chalk.yellow.bold('⚠ ') + chalk.white(message), {
      padding: 1,
      borderStyle: 'round',
      borderColor: 'yellow',
    })
  );
}

export function formatUsd(value) {
  const n = typeof value === 'number' ? value : 0;
  return chalk.green(`$${n.toFixed(2)}`);
}

export function truncateMiddle(str, size = 4) {
  if (!str || str.length <= size * 2 + 3) return str;
  return `${str.slice(0, size)}...${str.slice(-size)}`;
}
