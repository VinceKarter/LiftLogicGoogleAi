<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/15bdff0d-de8c-4e89-a42d-d2ec7ce30b2d

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`


### API configuration notes

Set these optional keys in `.env.local` for richer server features:

- `RAPIDAPI_KEY` for ExerciseDB lookups.
- `WGER_API_KEY` as an exercise data fallback provider.
- `SPOONACULAR_API_KEY` for nutrition endpoints.

If none are configured, exercise and nutrition endpoints now return clear `503` configuration errors instead of using embedded fallback secrets.
