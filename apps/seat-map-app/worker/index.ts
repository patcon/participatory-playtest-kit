import { featureRoom, routeRoom } from "@workspace/room/server";
import { seatMap } from "@workspace/seat-map/feature";

export class SeatMap extends featureRoom(seatMap) {}

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, seatMap, ctx.exports.SeatMap) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;
