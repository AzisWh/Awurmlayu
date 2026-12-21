export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
};

export type CommunitiesStackParamList = {
  CommunitiesList: undefined;
  CommunityDetail: {
    communityId: number;
    communityName: string;
  };
  EventDetail: {
    communityId: number;
    eventId: number;
    eventTitle: string;
  };
};

export type ActivitiesStackParamList = {
  ActivitiesList: undefined;
  ActivityDetail: {
    activityId: number;
    activityTitle: string;
  };
};

export type MainTabParamList = {
  HomeTab: undefined;
  RecordTab: undefined;
  ActivitiesTab: undefined;
  ProfileTab: undefined;
};
