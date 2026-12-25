import type { RunningActivityDto } from '../types/api';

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

export type RecordStackParamList = {
  RunModeSelect: undefined;
  RankedHub: undefined;
  RoutePreview: {
    routeId: number;
    routeName: string;
  };
  RecordRun: undefined;
  ShareActivity: {
    activity: RunningActivityDto;
  };
};

export type ActivitiesStackParamList = {
  ActivitiesList: undefined;
  ActivityDetail: {
    activityId: number;
    activityTitle: string;
  };
  RouteFlyover: {
    activity: RunningActivityDto;
  };
  ShareActivity: {
    activity: RunningActivityDto;
  };
};

export type MainTabParamList = {
  HomeTab: undefined;
  RecordTab: undefined;
  ActivitiesTab: undefined;
  ProfileTab: undefined;
};
