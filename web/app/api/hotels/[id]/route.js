import { catalogItem, mapHotel } from "@/lib/catalog";
import { catalogHotel } from "@/lib/serialize";
import { syncHotelToTrips } from "@/lib/resourceSync";

export const dynamic = "force-dynamic";

const { GET, PUT, DELETE } = catalogItem({
  model: "hotel",
  mapBody: mapHotel,
  // Details (never prices) follow into the agency's open trips.
  afterUpdate: syncHotelToTrips,
  serialize: catalogHotel,
});
export { GET, PUT, DELETE };
