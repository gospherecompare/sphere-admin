import React from "react";
import ViewMobiles from "./ViewMobiles";
import { isUpcomingOrPreorder } from "../utils/mobileStatus";

const ViewUpcomingMobiles = () => (
  <ViewMobiles
    title="Upcoming launches"
    subtitle="Track announced devices and schedule catalogue publication."
    totalLabel="Upcoming Mobiles"
    filterFn={isUpcomingOrPreorder}
    excludeUpcoming={false}
    upcomingMode
  />
);

export default ViewUpcomingMobiles;
