@shapes
Feature: Shapes and the place the view shows
  The shapes of a GeoJSON layer are found by the name in their properties; a place is latitude, longitude.

  Background:
    Given I am on "/"
    And the map should be shown

  Scenario: The shapes drawn
    Then the map should have 2 shapes
    And the map view should show the shape "Danube"
    And the map view should show the shape "Rhine"

  Scenario: Click a shape
    When I turn on the "Mountain ranges" layer
    And I click the shape "Alps"
    Then the map should show a popup
    And the popup should have the heading "Alps"
    And the popup should read "A rough outline of the range"

  Scenario: The view shows a place
    Then the map view should show the place 48.8566, 2.3522
    When I press "Show Rome"
    Then the map should be centred on 41.9028, 12.4964
    And the map view should show the place 41.9028, 12.4964
    And the map view should not show the place 48.8566, 2.3522
    And the map view should not show the shape "Rhine"
