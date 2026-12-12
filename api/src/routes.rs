use axum::{
    Json, Router,
    extract::Path,
    http::StatusCode,
    response::{IntoResponse, Response},
    routing::get,
};
use serde::Serialize;

use crate::profile::{self, Profile};

pub fn router() -> Router {
    Router::new().route("/api/profiles/{username}", get(get_profile))
}

async fn get_profile(Path(username): Path<String>) -> Result<Json<&'static Profile>, ApiError> {
    profile::find(&username)
        .map(Json)
        .ok_or(ApiError::ProfileNotFound)
}

#[derive(Debug)]
enum ApiError {
    ProfileNotFound,
}

#[derive(Serialize)]
struct ErrorBody {
    error: &'static str,
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        let (status, error) = match self {
            Self::ProfileNotFound => (StatusCode::NOT_FOUND, "profile_not_found"),
        };
        (status, Json(ErrorBody { error })).into_response()
    }
}

#[cfg(test)]
mod tests {
    use std::collections::HashSet;

    use axum::{
        body::{Body, to_bytes},
        http::{Request, Uri},
    };
    use serde_json::{Value, json};
    use tower::ServiceExt;

    use super::*;

    async fn get_json(path: &str) -> (StatusCode, Value) {
        let request = Request::get(path).body(Body::empty()).unwrap();
        let response = router().oneshot(request).await.unwrap();
        let status = response.status();
        let body = to_bytes(response.into_body(), usize::MAX).await.unwrap();
        (status, serde_json::from_slice(&body).unwrap())
    }

    async fn groups() -> Vec<Value> {
        let (_, profile) = get_json("/api/profiles/avaradharaju").await;
        profile["groups"].as_array().unwrap().clone()
    }

    fn links(group: &Value) -> &Vec<Value> {
        group["links"].as_array().unwrap()
    }

    #[tokio::test]
    async fn a1_profile_matches_fixture() {
        let fixture: Value =
            serde_json::from_str(include_str!("../tests/fixtures/profile.json")).unwrap();
        let (status, profile) = get_json("/api/profiles/avaradharaju").await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(profile, fixture);
    }

    #[tokio::test]
    async fn a2_groups_are_in_order_with_expected_link_counts() {
        let groups = groups().await;
        let summary: Vec<_> = groups
            .iter()
            .map(|group| (group["id"].as_str().unwrap(), links(group).len()))
            .collect();
        assert_eq!(summary, [("social", 4), ("featured", 1), ("experience", 3)]);
    }

    #[tokio::test]
    async fn a3_link_ids_and_urls_are_unique_and_https() {
        let groups = groups().await;
        let (mut ids, mut urls) = (HashSet::new(), HashSet::new());
        for link in groups.iter().flat_map(links) {
            let url = link["url"].as_str().unwrap();
            assert!(ids.insert(link["id"].as_str().unwrap()), "{link}");
            assert!(urls.insert(url), "{link}");
            let uri: Uri = url.parse().unwrap();
            assert_eq!(uri.scheme_str(), Some("https"), "{link}");
            assert!(uri.host().is_some(), "{link}");
        }
    }

    #[tokio::test]
    async fn a4_only_cards_have_a_description() {
        for group in groups().await {
            let is_card = group["id"] != "social";
            for link in links(&group) {
                assert_eq!(link["description"].is_string(), is_card, "{link}");
                assert_eq!(link["description"].is_null(), !is_card, "{link}");
            }
        }
    }

    #[tokio::test]
    async fn a6_avatar_url_is_https() {
        let (_, profile) = get_json("/api/profiles/avaradharaju").await;
        let url = profile["avatar_url"].as_str().unwrap();
        assert_eq!(url, "https://github.com/avaradharaju.png");
        let uri: Uri = url.parse().unwrap();
        assert_eq!(uri.scheme_str(), Some("https"));
        assert_eq!(uri.host(), Some("github.com"));
    }

    #[tokio::test]
    async fn a5_unknown_username_is_not_found() {
        let (status, body) = get_json("/api/profiles/nobody").await;
        assert_eq!(status, StatusCode::NOT_FOUND);
        assert_eq!(body, json!({ "error": "profile_not_found" }));
    }
}
