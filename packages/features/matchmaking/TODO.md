# Matchmaking to do

- **A particle simulation on the front screen.** For now the front shows only the activity's name. Once the port's fixups are in, it gets a particle simulation of the room.
- **Consider generalizing the activity placeholder card.** Arrivals (`src/participant/ActivityCard.tsx`) and matchmaking (`src/ActivityCard.tsx`) draw the same dashed card: "Placeholder", "Activity" and a line saying what would happen. They differ in that line, in matchmaking's `children` (the group, or the emcee's note), and in arrivals' full-screen fade-in around it. One card in `@workspace/ui`, taking the line and children, would serve both, with arrivals keeping its fade-in wrapper.
