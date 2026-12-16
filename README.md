# ARKTECH AIT

> **Satellite-Powered Agricultural Intelligence & Precision Irrigation Platform**

ARKTECH is an agricultural monitoring and decision-support dashboard that combines multi-temporal Earth observation data with field-level analytics. It helps users explore crop classification, vegetation health, moisture stress, and irrigation guidance.

## Project objectives

- Support agricultural decisions with satellite-based monitoring.
- Highlight crop health changes and moisture stress with vegetation and water indices.
- Provide field-specific irrigation guidance to support efficient water use.
- Present satellite imagery and agricultural indicators in one interactive dashboard.

## Key features

- **Crop classification:** Explore crop classes and compare RGB and classified imagery.
- **Crop phenology:** Review seasonal vegetation-index curves and growth-stage milestones.
- **Moisture stress and water deficit:** Inspect stress indicators and estimated crop water deficit.
- **Irrigation advisory:** Review field-level recommendations based on the demo dataset.
- **Satellite explorer:** Switch between imagery and index layers, including NDVI, NDWI, and SAR.
- **Geospatial mapping:** View example fields, boundaries, and field telemetry on an interactive map.
- **Reports:** Preview report summaries and export the displayed datasets to CSV or PDF.

> **Demo data:** The frontend includes deterministic sample data for demonstration. Treat the displayed analytics and advisories as examples, not operational agricultural guidance.

## Tech stack

- React and TypeScript
- Vite and Oxlint
- Tailwind CSS
- Leaflet and React-Leaflet
- Recharts and Lucide React
- REST client with an optional FastAPI backend

## Getting started

### Prerequisites

Install Node.js and npm. Use a Node.js version supported by the Vite version in the package.json file.

### Install dependencies

1. Clone the repository: git clone https://github.com/dhruvatalibidi4121-blip/arktech_etp.git
2. Change into the project folder: cd arktech_etp
3. Install dependencies: npm install

### Configure the environment

Copy .env.example to .env.

On Windows PowerShell, run: Copy-Item .env.example .env

On macOS or Linux, run: cp .env.example .env

Set VITE_API_BASE_URL to your backend URL when connecting to a FastAPI service. Set VITE_USE_MOCK=true to run the frontend with the included demo data.

### Run the app

Run npm run dev. Vite prints the local development URL in the terminal (usually http://localhost:5173).

### Check the project

- npm run lint
- npm run build

To preview a production build locally, run npm run preview.

## SMS bridge

The optional SMS bridge is started with npm run sms-bridge. Configure its environment variables from .env.example before connecting it to an SMS provider. Keep real credentials in your local .env file and never commit them.

## Contributing

Create a feature branch, make a focused change, and run the lint and build commands before opening a pull request. See [CONTRIBUTING.md](CONTRIBUTING.md) for the contribution workflow.

## License

This project is licensed under the MIT License.
