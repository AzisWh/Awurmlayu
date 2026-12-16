<?php

namespace App\Enums;

enum CommunityRole: string
{
    case Owner = 'owner';
    case Admin = 'admin';
    case Member = 'member';
}
