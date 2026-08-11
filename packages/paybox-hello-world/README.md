# PayBox Hello World

This project is a minimal example of how to connect to PayBox using an API key and interact with PayBox features through the SDK.

## Overview

The example loads configuration from a `.env` file, uses your PayBox API key, and queries portfolio data for both EVM and Solana wallet address.

It then prints the portfolio information returned by PayBox.

## Requirements

- Node.js 18 or newer
- pnpm
- Your PayBox API key
- Your EVM wallet address connected to PayBox
- Your Solana wallet address connected to PayBox

## Installation

Install the dependencies:

```bash
pnpm install
```

Copy the example environment file and fill in your values:

```bash
cp .env.example .env
```

Example `.env`:

```env
PAYBOX_API_KEY=your_api_key
PAYBOX_EVM_ADDRESS=0x...
PAYBOX_SOL_ADDRESS=...
```

## Usage

Run the example:

```bash
pnpm start
```

The script will print the portfolio data for the configured EVM and Solana wallets.

## Security

Keep your API key private and avoid committing secrets to version control.
