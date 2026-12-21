@zoom
Feature: Zoom
  The zoom buttons and a double click change the zoom level; each step waits until the zoom animation is over and the
  tiles of the new level are loaded.

  Background:
    Given I am on "/"
    And the map should be shown

  Scenario: Zoom in and out
    Then the zoom level of the map should be 4
    When I zoom in on the map
    Then the zoom level of the map should be 5
    When I zoom in on the map 2 times
    Then the zoom level of the map should be 7
    When I zoom out on the map
    Then the zoom level of the map should be 6
    And the zoom level of the map should be at least 5
    And zooming in on the map should be available

  Scenario: The farthest zoom level
    When I zoom out on the map
    Then the zoom level of the map should be 3
    And zooming out on the map should not be available
    And zooming in on the map should be available
    And the zoom level of the map should be at most 3

  Scenario: Double-click to zoom in
    When I double-click the map
    Then the zoom level of the map should be 5
