import { catalogItem, mapDestination } from "@/lib/catalog";
import { catalogDestination } from "@/lib/serialize";
import { syncDestinationToTrips } from "@/lib/resourceSync";

export const dynamic = "force-dynamic";

const { GET, PUT, DELETE } = catalogItem({
  model: "destination",
  mapBody: mapDestination,
  // Details (never prices) follow into the agency's open trips.
  afterUpdate: syncDestinationToTrips,
  serialize: catalogDestination,
});
export { GET, PUT, DELETE };
