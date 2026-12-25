import type { KalcerResultDto, RunningActivityDto } from '../types/api';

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
  KalcerCamera: {
    activity: RunningActivityDto;
  };
  KalcerResult: {
    activity: RunningActivityDto;
    kalcerResult: KalcerResultDto;
    localPhotoUri?: string | null;
  };
  ShareActivity: {
    activity: RunningActivityDto;
    initialPhotoUri?: string | null;
    initialShowKalcerStamp?: boolean;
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
  KalcerCamera: {
    activity: RunningActivityDto;
  };
  KalcerResult: {
    activity: RunningActivityDto;
    kalcerResult: KalcerResultDto;
    localPhotoUri?: string | null;
  };
  ShareActivity: {
    activity: RunningActivityDto;
    initialPhotoUri?: string | null;
    initialShowKalcerStamp?: boolean;
  };
};

export type MainTabParamList = {
  HomeTab: undefined;
  RecordTab: undefined;
  ActivitiesTab: undefined;
  ProfileTab: undefined;
};
